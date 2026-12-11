# Sakxu Portfolio & CMS

A complete, production-ready, self-hostable personal portfolio website, visual drag-and-drop page builder, and content management system built with **Node.js**, **Express**, **MongoDB**, **HTML5/CSS3**, and **Vanilla JavaScript**.

## Highlights

- **7-Step Setup Wizard (`/setup`)**: Guided MongoDB connection testing, automatic collection & index creation, Owner account creation, template selection, optional SMTP verification, and permanent setup lock.
- **5 Distinct Portfolio Templates**: Minimal Developer, Creative Designer, Professional Freelancer, Photography Portfolio, and Personal Blog & Portfolio — switchable without losing content.
- **Advanced Theme Editor**: 5 built-in themes + unlimited custom themes, light/dark/system visitor switcher, JSON import/export, and custom CSS.
- **Visual Drag-and-Drop Page Builder**: 19+ section types (Hero, Text, Images, Video, Buttons, Gallery, Projects, Skills, Stats, Timeline, Testimonials, FAQ, Contact Form, Social Links, Code Blocks, Dividers, Columns, Embeds, Sanitized HTML) with revision history and drafts.
- **Full Admin Dashboard (`/admin`)**: Real privacy-first analytics, Media Library (Local, MongoDB GridFS, Cloudinary, Cloudflare R2, S3), RBAC roles & permissions, TOTP 2FA, SEO (`sitemap.xml`, `robots.txt`, JSON-LD, RSS), SMTP email templates & logs, Backup & Restore, and Audit Logs.

## Quick Start

```bash
cp .env.example .env
npm install
npm start
```

Open `http://localhost:3000` — you will be automatically guided through the `/setup` wizard.

## Documentation

- [Installation & Deployment Guide](docs/INSTALLATION.md)
- [Troubleshooting Guide](docs/TROUBLESHOOTING.md)

## Testing

```bash
npm test
```
