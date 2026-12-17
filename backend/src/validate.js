const CATEGORIES = ['Bug', 'Suggestion', 'Compliment'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

// Returns { value } when the input is valid, or { errors } with one message per bad field.
function validateFeedback(body) {
  const input = body && typeof body === 'object' ? body : {};
  const errors = {};

  const name = text(input.name);
  if (!name) errors.name = 'Name is required';
  else if (name.length > 80) errors.name = 'Name must be 80 characters or fewer';

  const email = text(input.email).toLowerCase();
  if (!email) errors.email = 'Email is required';
  else if (email.length > 254 || !EMAIL_RE.test(email)) errors.email = 'Email is not valid';

  const category = text(input.category);
  if (!CATEGORIES.includes(category)) errors.category = `Category must be one of: ${CATEGORIES.join(', ')}`;

  const rating = Number(input.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) errors.rating = 'Rating must be a whole number from 1 to 5';

  const message = text(input.message);
  if (!message) errors.message = 'Message is required';
  else if (message.length > 300) errors.message = 'Message must be 300 characters or fewer';

  if (Object.keys(errors).length) return { errors };
  return { value: { name, email, category, rating, message } };
}

module.exports = { validateFeedback, CATEGORIES };
