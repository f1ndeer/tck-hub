// Vercel Serverless Function: /api/rss?url=https://example.com/rss.xml
export default async function handler(req, res) {
    // CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate');

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    const { url } = req.query;

    if (!url) {
        return res.status(400).json({ error: 'Missing url parameter' });
    }

    // Разрешённые домены (безопасность)
    const ALLOWED = [
        'pravda.com.ua', 'tsn.ua', 'unian.ua', 'dou.ua', 'itc.ua',
        'bbci.co.uk', 'theguardian.com', 'howtogeek.com',
        'techcrunch.com', 'habr.com', 'ain.ua', 'lb.ua',
        'epravda.com.ua', 'nv.ua', 'suspilne.media',
    ];

    try {
        const parsed = new URL(url);
        const allowed = ALLOWED.some(d => parsed.hostname.endsWith(d));
        if (!allowed) {
            return res.status(403).json({ error: 'Domain not allowed' });
        }

        const response = await fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (compatible; TCK-HUB/1.0)',
                'Accept': 'application/rss+xml, application/xml, text/xml, */*',
            },
            signal: AbortSignal.timeout(10000),
        });

        if (!response.ok) {
            return res.status(response.status).json({ error: `Upstream ${response.status}` });
        }

        const text = await response.text();
        res.setHeader('Content-Type', 'application/xml; charset=utf-8');
        return res.status(200).send(text);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
}