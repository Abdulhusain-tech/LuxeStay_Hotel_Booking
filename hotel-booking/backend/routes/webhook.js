const express = require('express');
const router = express.Router();
const { Webhook } = require('svix');
const User = require('../models/User');

// Clerk webhook - syncs user events from Clerk to MongoDB
router.post('/clerk', async (req, res) => {
  try {
    const webhookSecret = process.env.CLERK_WEBHOOK_SECRET;
    if (!webhookSecret) {
      return res.status(503).json({ error: 'Clerk webhook secret not configured' });
    }

    const svixId = req.headers['svix-id'];
    const svixTimestamp = req.headers['svix-timestamp'];
    const svixSignature = req.headers['svix-signature'];
    if (!svixId || !svixTimestamp || !svixSignature) {
      return res.status(400).json({ error: 'Missing Svix verification headers' });
    }

    const wh = new Webhook(webhookSecret);
    const rawBody = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : JSON.stringify(req.body);
    const payload = wh.verify(rawBody, {
      'svix-id': svixId,
      'svix-timestamp': svixTimestamp,
      'svix-signature': svixSignature
    });

    const { type, data } = payload;

    switch (type) {
      case 'user.created': {
        const email = data.email_addresses?.[0]?.email_address;
        const name = [data.first_name, data.last_name].filter(Boolean).join(' ') || email?.split('@')[0] || 'User';
        await User.findOneAndUpdate(
          { clerkId: data.id },
          { clerkId: data.id, email, name, avatar: data.image_url || '' },
          { upsert: true, new: true }
        );
        break;
      }
      case 'user.updated': {
        const email = data.email_addresses?.[0]?.email_address;
        const name = [data.first_name, data.last_name].filter(Boolean).join(' ') || 'User';
        await User.findOneAndUpdate(
          { clerkId: data.id },
          { email, name, avatar: data.image_url || '' }
        );
        break;
      }
      case 'user.deleted': {
        await User.findOneAndDelete({ clerkId: data.id });
        break;
      }
    }

    res.json({ received: true });
  } catch (err) {
    console.error('Webhook error:', err);
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
