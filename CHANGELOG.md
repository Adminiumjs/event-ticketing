# Changelog

## 0.2.8

Needs Adminium 0.3.62 or later (0.2.7 needed 0.3.49): **update Adminium first**, then the app.

- **Paying online.** Event Ticketing takes payments online through Adminium's own pay page, with the Stripe or
  PayPal account you connect in Adminium; nothing changes until someone who manages payments switches the app on in
  **Studio → Payments → Apps**. See "Paying online" in the README for what checkout, waitlist offers, the box office
  and refunds then do.
- **The same law's words on the online press.** Choosing "Pay now" at checkout ends with **Order and pay** (German
  *Zahlungspflichtig bestellen*), never the amount on the button: the total stands just above it, as for the door and
  the transfer since 0.2.7.
- **A course's early-start ask before the pay page.** For a course or training that starts before the buyer's
  withdrawal period ends, the order goes to the pay page only once the box is ticked, as it goes to the door or the
  transfer only then since 0.2.7.
- **The tickets e-mail of an order paid online** carries the "no right of withdrawal" line, or a course's withdrawal
  information and form, as the other order e-mails do since 0.2.7.

The update adds what paying online keeps (on orders, payments and refunds, and the switch for automatic refunds) and
keeps every row as it was.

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
- If the course starts before the buyer's 14-day withdrawal period ends, the buyer must tick a box asking you to
  start it inside the period (and saying they know what that costs them if they withdraw). Adminium decides when the
  box is needed (an order online, or a waitlist offer claimed online) and refuses the order without it; the order
  keeps when they asked, and the e-mail repeats it.
- A course sold at the box office or the door carries neither the withdrawal information nor the "no right of
  withdrawal" line: tell a phone buyer yourself where the law asks.
- The switch shows in a show's editor once the venue has a show saved on 0.2.7; on a venue with no shows yet, save
  the first show, then open it again to switch it on.
- Buyers withdraw by writing to you. There is no "Cancel a contract" button in the app yet: German law asks for one
  (section 356a BGB) where buyers in the EU have a right of withdrawal, and it comes in a later release. Until then,
  switch a show on only after taking advice.

**After updating**

- Check **Settings**: the venue's address and contact e-mail fill the withdrawal information and the form.
- If you edited the order e-mails' templates in Adminium, your edited copies do not carry the new lines: reset them,
  or add the lines yourself.
- If you run several copies of Event Ticketing on one server, update them back to back: the audience pages are
  shared, so a copy still on 0.2.6 already shows the new button words and the "no right of withdrawal" line, but its
  orders and e-mails have none of the new parts (no course switch, no early-start rule, no new e-mail lines).

The words are product guidance, not legal advice; have them checked for your venue.
