import { COLLECTIONS } from '../config/constants.js';
import { sha256 } from './crypto.js';

function parseUserAgent(ua = '') {
  const lower = ua.toLowerCase();
  let device = 'Desktop';
  if (/mobile|iphone|android.*mobile|windows phone/i.test(lower)) device = 'Mobile';
  else if (/ipad|tablet|android(?!.*mobile)/i.test(lower)) device = 'Tablet';

  let browser = 'Other';
  if (lower.includes('edg/')) browser = 'Edge';
  else if (lower.includes('chrome/') && !lower.includes('edg/')) browser = 'Chrome';
  else if (lower.includes('firefox/')) browser = 'Firefox';
  else if (lower.includes('safari/') && !lower.includes('chrome/')) browser = 'Safari';

  return { device, browser };
}

export async function recordPageView(db, { path, referrer = '', ip = '', userAgent = '' }) {
  const settings = await db.collection(COLLECTIONS.WEBSITE_SETTINGS).findOne({ _id: 'global' });
  if (settings && settings.analyticsEnabled === false) return;

  const today = new Date().toISOString().slice(0, 10);
  // Daily-salted hash ensures privacy (no raw IP stored) while counting unique daily visitors
  const visitorHash = sha256(`${today}:${ip}:${userAgent}`).slice(0, 24);
  const { device, browser } = parseUserAgent(userAgent);
  let refHost = 'Direct';
  if (referrer) {
    try {
      refHost = new URL(referrer).hostname || 'Direct';
    } catch {
      refHost = 'Direct';
    }
  }

  await db.collection(COLLECTIONS.ANALYTICS).insertOne({
    date: today,
    month: today.slice(0, 7),
    path: String(path || '/').slice(0, 200),
    visitorHash,
    referrer: refHost,
    device,
    browser,
    createdAt: new Date().toISOString(),
  });
}

export async function getAnalyticsSummary(db, days = 30) {
  const sinceDate = new Date(Date.now() - days * 86400_000).toISOString().slice(0, 10);
  const col = db.collection(COLLECTIONS.ANALYTICS);

  const [totalsAgg, dailyAgg, pagesAgg, referrersAgg, devicesAgg, browsersAgg, popularProjects] = await Promise.all([
    col.aggregate([
      { $match: { date: { $gte: sinceDate } } },
      { $group: { _id: null, totalViews: { $sum: 1 }, uniqueSet: { $addToSet: '$visitorHash' } } },
      { $project: { _id: 0, totalViews: 1, uniqueVisitors: { $size: '$uniqueSet' } } },
    ]).toArray(),
    col.aggregate([
      { $match: { date: { $gte: sinceDate } } },
      { $group: { _id: '$date', views: { $sum: 1 }, uniqueSet: { $addToSet: '$visitorHash' } } },
      { $project: { date: '$_id', views: 1, uniqueVisitors: { $size: '$uniqueSet' }, _id: 0 } },
      { $sort: { date: 1 } },
    ]).toArray(),
    col.aggregate([
      { $match: { date: { $gte: sinceDate } } },
      { $group: { _id: '$path', views: { $sum: 1 } } },
      { $sort: { views: -1 } },
      { $limit: 10 },
      { $project: { path: '$_id', views: 1, _id: 0 } },
    ]).toArray(),
    col.aggregate([
      { $match: { date: { $gte: sinceDate } } },
      { $group: { _id: '$referrer', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 8 },
      { $project: { referrer: '$_id', count: 1, _id: 0 } },
    ]).toArray(),
    col.aggregate([
      { $match: { date: { $gte: sinceDate } } },
      { $group: { _id: '$device', count: { $sum: 1 } } },
      { $project: { device: '$_id', count: 1, _id: 0 } },
    ]).toArray(),
    col.aggregate([
      { $match: { date: { $gte: sinceDate } } },
      { $group: { _id: '$browser', count: { $sum: 1 } } },
      { $project: { browser: '$_id', count: 1, _id: 0 } },
    ]).toArray(),
    db.collection(COLLECTIONS.PROJECTS)
      .find({}, { projection: { title: 1, slug: 1, views: 1 } })
      .sort({ views: -1 })
      .limit(5)
      .toArray(),
  ]);

  const totals = totalsAgg[0] || { totalViews: 0, uniqueVisitors: 0 };
  return {
    totalViews: totals.totalViews,
    uniqueVisitors: totals.uniqueVisitors,
    daily: dailyAgg,
    popularPages: pagesAgg,
    popularProjects,
    referrers: referrersAgg,
    devices: devicesAgg,
    browsers: browsersAgg,
  };
}
