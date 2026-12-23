// Owner: Member 1 — server entry point. Each member adds the one line that mounts their route.
require('dotenv').config();
const path = require('path');
const express = require('express');

const app = express();
app.use(express.json({ limit: '5mb' }));

app.use('/api', require('./routes/upload'));      // Member 1
app.use('/api', require('./routes/categorise'));  // Member 1
app.use('/api', require('./routes/stats'));       // Member 2
app.use('/api', require('./routes/summary'));     // Member 2
app.use('/api', require('./routes/claims'));      // Member 3
app.use('/api', require('./routes/review'));      // Member 4
app.use('/api', require('./routes/ask'));         // Member 5

// Unknown API route
app.use('/api', (req, res) => res.status(404).json({ error: `No API route for ${req.method} ${req.originalUrl}` }));

// Any unexpected error → JSON message instead of a crash
app.use((err, req, res, next) => {
  console.error(err);
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'File is too large (max 5 MB).' });
  res.status(500).json({ error: 'Unexpected server error. Please try again.' });
});

// Serve the built React app (after `npm run build` in client/)
const dist = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(dist));
app.get(/^(?!\/api).*/, (req, res, next) => res.sendFile(path.join(dist, 'index.html'), (err) => err && next()));

const PORT = Number(process.env.PORT) || 5000;
app.listen(PORT, () => console.log(`SpendSense API running on http://localhost:${PORT}`));
