// Fixed across every page (the owner). Edit here, then redeploy.
export const SENDER = {
  name: 'YOUR_FOUNDER_NAME', first_name: 'YOUR_FOUNDER_FIRST_NAME', company: 'YOUR_AGENCY_NAME', email: 'founder@yourdomain.com',
  photo: '/static/founder.jpg?v=224', // v224: cache-bust so browsers fetch the sharper 800x800 headshot
  calendly_url: 'https://cal.com/your-handle/audit',
  calendly_title: 'Free Email & SMS Audit - YOUR_FOUNDER_NAME',
  calendly_blurb: "On this free audit call, we'll look at your current email and SMS setup and find where you may be leaving revenue on the table.",
};
export const DEFAULTS = {
  headline: '{first}, {service_offer}',
  headline_accent: 'completely for free', // short highlight pulled from the OFFER when possible
  headline_sub: "Take a look at what we made - this is the type of stuff we'd want to do for your business, to make you more money.",
  service_offer: 'we will run your entire email marketing for the next 30 days completely for free',
  offer: '{service_offer}.',
  offer_accent: '',
};
export const FALLBACK_THEME = {
  name: '', url: '', logo: null, favicon: null, home: null, products: [], about_text: '',
  colors: { background: '#ffffff', surface: '#f3f1ec', text: '#1a1a1a', primary: '#1a1a1a', on_primary: '#ffffff', accent: '#e9d8b4', on_accent: '#111111', button_radius: '6px' },
  fonts: { heading: { family: 'Hanken Grotesk' }, body: { family: 'Hanken Grotesk' } },
};
