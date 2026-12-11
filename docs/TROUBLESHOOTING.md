# Troubleshooting Guide

## Setup Wizard Locked (`403 Setup wizard is permanently locked`)
Once `installed: true` is written to `website_settings`, `/setup` is permanently locked for security. Log in at `/admin/login` instead.

## MongoDB Connection Fails
- On MongoDB Atlas, ensure Network Access allows your server's IP (or `0.0.0.0/0` for serverless hosts like Vercel/Render).
- Verify `MONGODB_URI` has no unescaped special characters in the password.

## Media Uploads on Serverless Hosts
Never use `STORAGE_PROVIDER=local` on Vercel or Render free tier. The app automatically falls back to `gridfs` in serverless environments, or configure `cloudinary`, `r2`, or `s3`.

## CSRF Token Errors (`403 Invalid or missing CSRF token`)
Ensure cookies are enabled and `APP_URL` matches your protocol (`https://` in production, `http://` locally).
