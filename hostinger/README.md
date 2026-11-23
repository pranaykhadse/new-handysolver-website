# Deploying the static site to Hostinger (shared hosting)

1. `npm run build:static` creates the `static-site/` folder (about 21 MB).
2. In hPanel > Files > File Manager (or FTP), open `public_html` and upload the **contents** of `static-site/`
   (including the hidden `.htaccess`). Delete the old default files first.
3. Forms: in `public_html/api/`, copy `config.sample.php` to `config.php` and fill it in (contact_to, smtp_user, smtp_pass = a Google App Password, and the Supabase service key for the job-application copy).
4. hPanel > Domains: point `handysolver.com` at this hosting, then turn on the free SSL certificate.
5. Test: home, /gallery, /careers/open-roles, /team, a contact-form message and an old address such as /gallery.html.

Re-uploading a new build: upload everything in `static-site/` again EXCEPT leave your `api/config.php` alone.

Content edits (jobs, gallery, team, testimonials, case studies) show up on the live site without a re-upload,
because the pages read them from Supabase in the browser. The admin panel is not part of this build.
