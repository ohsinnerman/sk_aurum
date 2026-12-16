# Owner's guide to the SK AURUM admin panel

This guide is for the owner. You do not need to know any code. Everything is done in your web browser, on a computer or a phone.

**The most important idea:** changes you **Save** are stored straight away, but visitors only see them after you press **Publish**. Think of Save as writing in a notebook and Publish as putting the new page on the shop window.

## 1. Logging in

1. Go to your website address and add `/admin` at the end, for example `https://your-website/admin`. (You will be sent to the login page.)
2. Type your **email address** and **password**, then press the sign-in button.
3. You see the **Dashboard**. The menu on the left (or behind the menu button on a phone) has: Dashboard, Content, Categories, Items, Media, Enquiries, Careers, and for the owner only: Settings, Users and Audit.
4. When you are finished, press **Log out**, especially on a shared computer.

Your password is never shown to anyone and there is no "default" password. If you cannot get in, see [section 10](#10-if-you-are-locked-out).

## 2. Changing the words on the website

1. Open **Content** in the menu.
2. Pick the text you want to change. Texts are grouped by page: Home, About, Vision & Mission, Why Choose, Future Plans, Founder, Careers and Privacy.
3. Type your change in the box. For longer texts there is a **Preview** beside the box that shows how it will look.
4. Press **Save**. (The button is greyed out until you change something. **Discard changes** puts the old text back.)
5. When all your changes are saved, press **Publish** at the top of the page (see [section 6](#6-publishing-your-changes)).

The box shows how many letters you have used out of the allowed amount, so you know if a text is too long.

### Writing with Markdown (very short version)

Longer texts use "Markdown", a simple way to add headings and emphasis with ordinary keyboard symbols:

| You type                              | You get                            |
| ------------------------------------- | ---------------------------------- |
| `## A heading`                        | a heading                          |
| `**important**`                       | **important** (bold)               |
| `*gentle*`                            | _gentle_ (italic)                  |
| `- first` then `- second`             | a bulleted list (one `-` per line) |
| a blank line                          | starts a new paragraph             |
| `[our email](mailto:you@example.com)` | a clickable link                   |

Do not paste web page code (HTML); it is removed for safety. Facts such as prices, addresses, awards or customer numbers should only be added if they are true and you can prove them.

## 3. Photographs

### Adding a photograph

1. Open **Media**.
2. Choose a category (and an item, if the photo belongs to one) in **Attach to category** / **Attach to item**. You can leave both empty and attach it later.
3. Drag the picture onto the box, or click it to pick a file. Use a **JPEG, PNG, WebP or AVIF** picture, **no bigger than 5 MB**.
4. Type the **Alt text** (see below). The **Upload photograph** button works only when it is filled in.
5. Press **Upload photograph**, wait for it to appear in the list, then **Publish**.

The website makes smaller copies for phones and removes hidden information such as the place where a photo was taken. You do not need to resize anything first.

### What is "alt text"?

Alt text is one short sentence that describes the picture in words, for example _"Stainless steel pressure cooker with a black handle on a white table"_. It is read aloud to people who cannot see the picture, shown if the picture fails to load, and helps search engines. Describe what is visible; do not write "image of" and do not stuff it with keywords. You can fix alt text later with **Save alt**.

### Replacing a photograph

There is no "replace" button. Instead: upload the new photograph, put it where you want it (see below), then delete the old one with the delete (bin) button and confirm. Deleting is permanent.

### Putting photographs in order

In a category's gallery, the **first** photograph is also the cover picture on the Products page. Reorder with the **Move up** and **Move down** buttons beside each photograph (or drag it on a computer).

## 4. Categories and items

- **Categories** (for example Home Appliances) are the six cards on the Products page. Open **Categories** to change a category's name, description, icon and the title and description shown in search results ("SEO title" and "SEO description"). A category switched off with the **Published** switch disappears from the website.
- **Items** are optional example products inside a category. Open **Items**, choose the category, then **create** an item with a name and short description. New items start **unpublished** (hidden): switch **Published** on when ready. There are no prices or stock on the website.
- **Reordering:** use **Move up** and **Move down** (or drag) to change the order in which categories or items appear.
- A category that still has items cannot be deleted. Delete or move its items first.

Remember to **Publish** afterwards.

## 5. Customer enquiries

Open **Enquiries** to see messages sent through the contact form, newest first. You also get an email for each one (at the address set for notifications).

1. **Open** an enquiry to read it. You can search by name or email and filter by status.
2. Set its **Status** as you work: **New**, **Read**, **Replied** or **Archived**. This is only your own to-do list; customers never see it.
3. **Export CSV** downloads all enquiries as a spreadsheet file (opens in Excel or Google Sheets).
4. A red **Email failed** mark means the notification email to you did not go out (the enquiry itself is safe). Press **Retry failed emails**.

Always reply to people from your own email or phone, using the details they gave.

## 6. Publishing your changes

Press **Publish** at the top of the panel after you have saved changes. A message tells you the website now shows your latest changes, and the panel shows **Last published** with the time. If it says the website could not be refreshed, your changes are still saved and will appear on their own within a few minutes; if they do not, tell your developer.

Publishing is safe to repeat as often as you like.

## 7. Careers openings

Open **Careers**. There are two lists.

- **Openings**: add a job or opportunity with **Title**, **Location**, **Type** (for example full time), **Description** and **Active**. Active openings show on the Careers page; inactive ones are hidden. With no active openings the page says "Current openings will be announced here." **Only add roles that really exist.**
- **Careers interest**: messages from people who want to work with you. You can export them as a CSV file.

**Publish** afterwards.

## 8. Settings (owner only)

Open **Settings** for your **phone number**, **contact email**, **WhatsApp number** (digits only, with the country code, for example 91 followed by the number), your **social media links** (leave any you do not have empty and they stay hidden) and:

- **Company suffix:** leave this **empty until the company is officially incorporated**. After incorporation, type the legal ending, for example _Private Limited_, and the website will show "SK AURUM Private Limited" everywhere. Do not fill it in earlier: it would claim something that is not yet true.
- **Analytics enabled:** off unless you want to measure visitors. Visitors are still asked for consent first.

Press **Save settings**, then **Publish**.

The **Users** page (owner only) lets you add an **editor** account for a helper. Editors can change content and read enquiries but cannot change settings, add users or delete data. **Audit** (owner only) lists who changed what and when.

## 9. Privacy requests: "please delete my data"

If someone asks you to delete the information they sent you:

1. Open **Enquiries** and press **Delete by email** (owner only).
2. Type the person's email address exactly and confirm **Delete permanently**.
3. The panel tells you how many enquiries and careers messages were removed. This cannot be undone. The audit log records the numbers, not the email address.

Anyone can also ask to see their data: find their enquiries and send them what you hold (the CSV export helps). The website also deletes enquiries older than 24 months automatically.

> The privacy policy text on the website is a **draft only. To be reviewed by a qualified lawyer, including alignment with India's Digital Personal Data Protection Act, 2023.** Please have it reviewed before you rely on it.

## 10. If you are locked out

- **Wrong password too many times:** after 5 wrong tries the account is locked for **15 minutes**. Wait, then try again with the right password.
- **Forgot your password:** ask your developer to run the password reset command (`admin:create --reset-password`) for your email. This also logs you out everywhere. Pick a new password of at least 12 characters, mixing letters with numbers or symbols.
- **Signed out suddenly:** your session lasts a few minutes between activity and up to a week; just log in again. Unsaved changes in a text box can be lost, so Save often.
- **The panel says it cannot reach the server:** the service may be waking up after being idle (it can take up to a minute on the free plan). Wait a minute and refresh.
- **You think someone else has your password:** change it straight away (ask your developer), and tell them. They can sign out every session and review the Audit page.

## Quick reference

| I want to...           | Go to                      | Then                                 |
| ---------------------- | -------------------------- | ------------------------------------ |
| Change a sentence      | Content                    | Save, then Publish                   |
| Add a photograph       | Media                      | Alt text, Upload photograph, Publish |
| Hide a product item    | Items                      | Turn off Published, Save, Publish    |
| Read customer messages | Enquiries                  | Set the status                       |
| Add a job opening      | Careers                    | Fill the form, Active, Publish       |
| Change phone or email  | Settings (owner)           | Save settings, Publish               |
| Delete someone's data  | Enquiries, Delete by email | Confirm                              |
