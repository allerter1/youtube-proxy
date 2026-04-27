// api/proxy.js - پروکسی برای رد شدن از فیلتر
export default async function handler(req, res) {
  try {
    const url = req.query.url;
    
    if (!url) {
      return res.status(400).json({ error: 'URL parameter is required' });
    }

    // دامنه‌های مجاز یوتیوب
    const allowedDomains = [
      'youtube.com', 'www.youtube.com', 'm.youtube.com',
      'googlevideo.com', 'ytimg.com',
      'googleapis.com', 'gstatic.com',
      'youtu.be', 'ggpht.com', 'doubleclick.net',
      'google.com', 'youtube-nocookie.com'
    ];

    try {
      const urlObj = new URL(url);
      const hostname = urlObj.hostname;
      
      const isAllowed = allowedDomains.some(domain => {
        if (domain.startsWith('*.')) {
          return hostname.endsWith(domain.slice(1)) || hostname === domain.slice(2);
        }
        return hostname === domain || hostname.endsWith('.' + domain);
      });

      if (!isAllowed) {
        return res.status(403).json({ error: 'Domain not allowed' });
      }
    } catch (e) {
      return res.status(400).json({ error: 'Invalid URL' });
    }

    // دریافت محتوا از اینترنت
    const fetch = (await import('node-fetch')).default;
    
    const headers = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': '*/*',
      'Accept-Language': 'en-US,en;q=0.9,fa;q=0.8',
      'Origin': 'https://www.youtube.com',
      'Referer': 'https://www.youtube.com/',
    };

    // کپی هدرهای مجاز از درخواست کاربر
    for (const [key, value] of Object.entries(req.headers)) {
      const lower = key.toLowerCase();
      if (['host', 'x-forwarded-for', 'x-real-ip', 'cf-connecting-ip'].includes(lower)) {
        continue;
      }
      if (lower.startsWith('x-') || lower === 'cookie' || lower === 'user-agent') {
        headers[key] = value;
      }
    }

    const response = await fetch(url, {
      method: req.method,
      headers: headers,
      body: req.method !== 'GET' && req.method !== 'HEAD' ? req.body : undefined,
      redirect: 'follow',
    });

    // هدرهای پاسخ
    const responseHeaders = {};
    for (const [key, value] of response.headers.entries()) {
      const lower = key.toLowerCase();
      if (['content-security-policy', 'x-frame-options', 'x-content-type-options'].includes(lower)) {
        continue;
      }
      responseHeaders[key] = value;
    }

    // اضافه کردن CORS
    responseHeaders['Access-Control-Allow-Origin'] = '*';
    responseHeaders['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
    responseHeaders['Access-Control-Allow-Headers'] = '*';

    // مدیریت OPTIONS
    if (req.method === 'OPTIONS') {
      res.writeHead(200, responseHeaders);
      return res.end();
    }

    // ارسال پاسخ
    const buffer = await response.buffer();
    res.writeHead(response.status, responseHeaders);
    res.end(buffer);

  } catch (error) {
    console.error('Proxy error:', error);
    res.status(500).json({ error: 'Proxy error: ' + error.message });
  }
}

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '10mb',
    },
    externalResolver: true,
  },
};