for (const target of document.querySelectorAll('[data-gift-qr]')) {
  if (typeof QRCode === 'function' && target.dataset.code) new QRCode(target, {text: target.dataset.code, width: 160, height: 160});
}
