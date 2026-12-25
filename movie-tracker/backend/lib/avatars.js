const Avatar = require('../models/Avatar');

// Avatars are resized in the browser before upload; this is a generous ceiling
const MAX_AVATAR_CHARS = 200 * 1024;
const DATA_URL_RE = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/;

const validAvatar = (v) => v === null
  || (typeof v === 'string' && v.length <= MAX_AVATAR_CHARS && DATA_URL_RE.test(v));

// Stores (or removes, when null) a user's picture. Returns the user fields to update.
async function saveAvatar(userId, dataUrl) {
  if (dataUrl === null) {
    await Avatar.deleteOne({ userId });
    return { avatarUpdatedAt: null };
  }
  const [, contentType, base64] = dataUrl.match(DATA_URL_RE);
  await Avatar.updateOne({ userId }, { contentType, data: Buffer.from(base64, 'base64') }, { upsert: true });
  return { avatarUpdatedAt: new Date() };
}

module.exports = { DATA_URL_RE, validAvatar, saveAvatar };
