# PocketStaffs homepage

A single static page. Deployed on Render as a static site (see render.yaml): no build step, publish directory is the repo root.

## Updating the page

- **Contact form:** submissions go to Formspree (`FORM_ENDPOINT` in `index.html`). If sending fails, the form opens the visitor's email app instead.
- **Demo video:** add the video file (for example `demo.mp4`) to the repo, then set `data-video="demo.mp4"` on `#demo-frame` in `index.html`. The video replaces the "coming soon" placeholder.
- **Testimonials:** the `#testimonials` section is hidden. Replace the bracketed placeholders with a real client quote, name and business, then remove the `hidden` attribute from the section.
