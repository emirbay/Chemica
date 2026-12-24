/*
 * Which web sites may embed this editor with Chemica.createEditor().
 * Pages on the same origin as the editor are always allowed.
 *
 *   window.domains = 'https://app.example.com';
 *   window.domains = ['https://a.example.com', 'https://b.example.com'];
 *   window.domains = /https:\/\/[a-z0-9-]+\.example\.com/;   // must match the whole origin
 *   window.domains = '*';                                    // anyone; avoid in production
 */
window.domains = window.location.origin;
