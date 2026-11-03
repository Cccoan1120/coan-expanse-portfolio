import { profile } from './content.js';
import { escapeHTML as h, safeUrl } from './schema.js';

const dialog = document.getElementById('contact-dialog');
document.getElementById('contact-title').textContent = profile.aboutTitle || `你好，我是${profile.name}`;
document.getElementById('about-identity').textContent = profile.identity || '';
document.getElementById('about-identity-note').textContent = profile.identityNote || '';
document.getElementById('about-copy').innerHTML = (profile.aboutParagraphs || [profile.intro]).map(p => `<p>${h(p)}</p>`).join('')
  + (profile.aboutClosing ? `<p class="about-closing"><strong>${h(profile.aboutClosing)}</strong></p>` : '');
document.getElementById('contact-links').innerHTML = profile.links.filter(link => !link.url.startsWith('mailto:')).map(link => `<a class="action-link" href="${h(safeUrl(link.url))}" target="_blank" rel="noopener noreferrer">${h(link.label)} ↗</a>`).join('');
document.getElementById('honors-list').innerHTML = (profile.honors || []).map(item => `<li><span>${h(item.year)}</span>${h(item.title)}</li>`).join('');
export function openContact() { dialog.showModal(); }
document.getElementById('close-contact').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const r = dialog.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
});
document.getElementById('reveal-email').addEventListener('click', event => {
  const link = document.getElementById('email-address');
  link.textContent = profile.email;
  link.href = `mailto:${profile.email}`;
  document.getElementById('email-details').hidden = false;
  event.currentTarget.hidden = true;
  link.focus();
});
document.getElementById('copy-email').addEventListener('click', async () => {
  const status = document.getElementById('copy-status');
  try {
    await navigator.clipboard.writeText(profile.email);
    status.textContent = '邮箱已复制';
  } catch {
    status.textContent = '复制未成功，可以选中邮箱手动复制，或再试一次。';
  }
});
