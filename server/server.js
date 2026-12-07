import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import compression from 'compression';
import { initDatabase, db } from './db/database.js';
import { packagesRouter } from './routes/packages.js';
import { bookingsRouter } from './routes/bookings.js';
import { paymentsRouter } from './routes/payments.js';
import { adminRouter } from './routes/admin.js';
import { galleryRouter } from './routes/gallery.js';
import { settingsRouter } from './routes/settings.js';
import { servicesRouter } from './routes/services.js';
import { blogsRouter } from './routes/blogs.js';
import { cateringRouter } from './routes/catering.js';
import { carRentalRouter } from './routes/carRental.js';
import { homestaysRouter } from './routes/homestays.js';

import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5001;

// Middleware
app.use(compression());
app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve uploaded assets statically with caching
app.use('/uploads', express.static(uploadsDir, {
  maxAge: '1d',
  setHeaders: (res) => {
    res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
  }
}));

// Initialize SQLite Schema & Seed Data
initDatabase();

// Mount Routes
app.use('/api/packages', packagesRouter);
app.use('/api/bookings', bookingsRouter);
app.use('/api/payment', paymentsRouter);
app.use('/api/gallery', galleryRouter);
app.use('/api/services', servicesRouter);
app.use('/api/blogs', blogsRouter);
app.use('/api/catering', cateringRouter);
app.use('/api/car-rental', carRentalRouter);
app.use('/api/homestays', homestaysRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/admin', adminRouter);

// Health check endpoints for Hostinger container probes
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', service: 'Journey Architect', uptime: process.uptime() });
});
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', service: 'Journey Architect Booking Backend', timestamp: new Date().toISOString() });
});

// Serve frontend production build if dist directory exists
const possibleDistPaths = [
  path.resolve(__dirname, '..', 'dist'),
  path.resolve(process.cwd(), 'dist'),
  path.resolve(__dirname, 'dist')
];
const distPath = possibleDistPaths.find(p => fs.existsSync(path.join(p, 'index.html'))) || possibleDistPaths[0];
console.log(`[Journey Architect] Frontend dist path: ${distPath} (exists: ${fs.existsSync(distPath)})`);

if (fs.existsSync(distPath)) {
  // 1. Long-lived immutable cache for fingerprinted frontend assets
  app.use('/assets', express.static(path.join(distPath, 'assets'), {
    maxAge: '1y',
    immutable: true
  }));

  // 2. Short cache for root static files (favicon, manifest, etc.)
  app.use(express.static(distPath, {
    maxAge: '1h',
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.html')) {
        res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
      }
    }
  }));

  // 3. Express 5 compatible SPA fallback with dynamic Open Graph meta tags for Facebook/WhatsApp link previews
  const indexHtmlPath = path.join(distPath, 'index.html');
  const escapeMetaAttr = (str = '') => String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const resolvePublicUrl = (rawUrl, origin) => {
    if (!rawUrl) return 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=1200&q=80';
    if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
    return `${origin}${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`;
  };

  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api') && !req.path.startsWith('/uploads')) {
      res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
      try {
        const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
        const host = req.get('host') || 'journeyarchitect.co.in';
        const origin = `${proto}://${host}`;
        const pageUrl = `${origin}${req.originalUrl}`;

        let ogMeta = null;

        // Check /blog/:slug or /blog?post=:slug
        const blogSlugMatch = req.path.match(/^\/blog\/([^/]+)\/?$/i);
        const blogSlug = blogSlugMatch ? decodeURIComponent(blogSlugMatch[1]) : (req.path === '/blog' && req.query.post ? String(req.query.post) : null);
        if (blogSlug) {
          const blog = db.prepare("SELECT title, excerpt, hero_image, slug FROM blogs WHERE slug = ? AND is_active = 1").get(blogSlug);
          if (blog) {
            ogMeta = {
              title: `${blog.title} | Journey Architect`,
              description: blog.excerpt || 'Read full travel guide & insights from Journey Architect, Kolkata.',
              image: resolvePublicUrl(blog.hero_image, origin),
              url: `${origin}/blog/${blog.slug}`
            };
          }
        }

        // Check /tours/:slug
        if (!ogMeta) {
          const tourMatch = req.path.match(/^\/tours\/([^/]+)\/?$/i);
          if (tourMatch) {
            const tour = db.prepare("SELECT name, short_description, description, featured_image, thumbnail, slug FROM packages WHERE slug = ?").get(decodeURIComponent(tourMatch[1]));
            if (tour) {
              ogMeta = {
                title: `${tour.name} | Journey Architect`,
                description: tour.short_description || (tour.description || '').slice(0, 180) || 'Explore handcrafted tour packages from Journey Architect.',
                image: resolvePublicUrl(tour.featured_image || tour.thumbnail, origin),
                url: `${origin}/tours/${tour.slug}`
              };
            }
          }
        }

        // Check /homestays/:slug
        if (!ogMeta) {
          const hsMatch = req.path.match(/^\/(?:homestays|homestay)\/([^/]+)\/?$/i);
          if (hsMatch) {
            const hs = db.prepare("SELECT name, short_description, description, thumbnail, slug FROM homestays WHERE slug = ?").get(decodeURIComponent(hsMatch[1]));
            if (hs) {
              ogMeta = {
                title: `${hs.name} | Journey Architect Homestays`,
                description: hs.short_description || (hs.description || '').slice(0, 180) || 'Handpicked mountain homestay & retreat.',
                image: resolvePublicUrl(hs.thumbnail, origin),
                url: `${origin}/homestays/${hs.slug}`
              };
            }
          }
        }

        if (ogMeta && fs.existsSync(indexHtmlPath)) {
          let html = fs.readFileSync(indexHtmlPath, 'utf-8');
          const safeTitle = escapeMetaAttr(ogMeta.title);
          const safeDesc = escapeMetaAttr(ogMeta.description);
          const safeImg = escapeMetaAttr(ogMeta.image);
          const safeUrl = escapeMetaAttr(ogMeta.url || pageUrl);

          html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
          html = html.replace(/<meta\s+name="title"\s+content="[^"]*"\s*\/?>/i, `<meta name="title" content="${safeTitle}" />`);
          html = html.replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${safeDesc}" />`);
          html = html.replace(/<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:type" content="article" />`);
          html = html.replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${safeUrl}" />`);
          html = html.replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${safeTitle}" />`);
          html = html.replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${safeDesc}" />`);
          html = html.replace(/<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image" content="${safeImg}" />`);
          html = html.replace(/<meta\s+property="twitter:url"\s+content="[^"]*"\s*\/?>/i, `<meta property="twitter:url" content="${safeUrl}" />`);
          html = html.replace(/<meta\s+property="twitter:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="twitter:title" content="${safeTitle}" />`);
          html = html.replace(/<meta\s+property="twitter:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="twitter:description" content="${safeDesc}" />`);
          html = html.replace(/<meta\s+property="twitter:image"\s+content="[^"]*"\s*\/?>/i, `<meta property="twitter:image" content="${safeImg}" />`);

          return res.type('html').send(html);
        }
      } catch (metaErr) {
        console.warn('OG meta injection fallback:', metaErr.message);
      }

      return res.sendFile(indexHtmlPath);
    }
    next();
  });
}

// Start Server
const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`[Journey Architect Booking API] Successfully started on http://0.0.0.0:${PORT}`);
});

server.on('error', (err) => {
  console.error('[Server Start Error]:', err);
});

process.on('uncaughtException', (err) => {
  console.error('[Uncaught Exception]:', err);
});

process.on('unhandledRejection', (reason) => {
  console.error('[Unhandled Rejection]:', reason);
});

