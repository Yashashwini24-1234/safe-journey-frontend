export function sendSOS(location) {
  const contacts = JSON.parse(localStorage.getItem("sosContacts")) || [];

  if (!contacts.length) {
    alert("⚠️ No emergency contacts added.");
    return;
  }

  const message =
    `🚨 SOS EMERGENCY!\n` +
    `I need help.\n` +
    `Live location: https://maps.google.com/?q=${location.lat},${location.lng}`;

  contacts.forEach(c => {
    if (c.tel && c.tel.length) {
      const phone = c.tel[0];
      window.open(`sms:${phone}?body=${encodeURIComponent(message)}`);
    }
  });

  alert("🚨 SOS message prepared for family members.");
}

