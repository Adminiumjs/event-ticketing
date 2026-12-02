# Changelog

## 0.2.7

Needs Adminium 0.3.49 or later, as 0.2.6 did. The update adds one column to the shows and seven to the orders, and
keeps every row as it was.

**What changes for your buyers**

- **The order button says the order is paid for.** In German law (section 312j BGB) a button that makes an order
  the buyer must pay for has to say so, or no contract is made; paying at the door or by transfer later counts too.
  So a priced checkout now ends with **Order and pay** (German *Zahlungspflichtig bestellen*), whichever way the
  buyer pays, and the total stands just above it. The page a transfer's confirm e-mail opens ends with **Confirm and
  pay** (German the same words), and so does that e-mail's button. Free tickets keep *Get my tickets*.
- **"No right of withdrawal".** A ticket for an event on a set date carries no right of withdrawal in EU consumer
  law, and the buyer must be told before ordering. Checkout, the transfer's confirm page and the order e-mails
  (*Your tickets*, *paid at the box office*, *waiting for your transfer*) now say so.

**New: "A course or training"** (a switch on each show, off by default)

- Switch it on only for a course, class or training whose buyers may keep the 14-day right of withdrawal; leave it
  off for a show, a gig or a talk on a set date.
- With it on, checkout says the buyer can withdraw within 14 days and opens the withdrawal information and the
  model withdrawal form, with your venue's name, address and contact e-mail in them; the order e-mails carry the
  same in place of the "no right of withdrawal" line.
- If the course starts within 14 days of the order, the buyer must tick a box asking you to start it inside the
  withdrawal period (and saying they know what that costs them if they withdraw). Adminium decides when the box is
  needed and refuses the order without it; the order keeps when they asked, and the e-mail repeats it.
- Buyers withdraw by writing to you. There is no "Cancel a contract" button in the app yet: German law asks for one
  (section 356a BGB) where buyers in the EU have a right of withdrawal, and it comes in a later release. Until then,
  switch a show on only after taking advice.

**After updating**

- Check **Settings**: the venue's address and contact e-mail fill the withdrawal information and the form.
- If you edited the order e-mails' templates in Adminium, your edited copies do not carry the new lines: reset them,
  or add the lines yourself.
- If you run several copies of Event Ticketing on one server, update them back to back: the audience pages are
  shared, and a copy still on 0.2.6 takes its checkout without the new parts.

The words are product guidance, not legal advice; have them checked for your venue.
