# Custom domain, SSL and www redirect checklist

This is the checklist used when connecting a custom domain to a Cloudflare Pages project. Replace `example.com` with the real domain.

## 1. Add the domain to the Pages project
1. Cloudflare dashboard → **Workers & Pages** → your project → **Custom domains** → **Set up a custom domain**.
2. Enter `example.com`.
3. If the domain's DNS is already on Cloudflare, Pages creates the `CNAME` record for you. If DNS is hosted elsewhere, either move the nameservers to Cloudflare, or add a `CNAME` for a subdomain (apex domains need Cloudflare DNS for Pages).
4. Wait for the domain status to change from *Verifying* to *Active*.

## 2. SSL/TLS
- A free Universal SSL certificate is issued automatically once the domain is active. This can take a few minutes, occasionally longer.
- Set **SSL/TLS → Overview → Encryption mode** to **Full (strict)**. Pages origins always present a valid certificate.
- Turn on **SSL/TLS → Edge Certificates → Always Use HTTPS**.
- Optional: enable **HSTS** there instead of (or as well as) the `Strict-Transport-Security` header in `src/_headers`. Only do this once you are sure every subdomain supports HTTPS.

## 3. Redirect www to the apex
`_redirects` only handles paths on the same host, so the host redirect is done with a Cloudflare rule:

1. Add a proxied DNS record for `www` (type `CNAME`, target `example.com`, proxy on) so the hostname reaches Cloudflare.
2. **Rules → Redirect Rules → Create rule**, using the *Redirect from WWW to root* template or:
   - When: Hostname equals `www.example.com`
   - Then: Dynamic redirect, `concat("https://example.com", http.request.uri.path)`, status `301`, preserve query string.

## 4. Verify
```bash
curl -sI https://example.com | head -n 15        # 200, with the headers from _headers
curl -sI http://example.com | head -n 5          # 301/308 to https
curl -sI https://www.example.com | head -n 5     # 301 to https://example.com/
curl -sI https://example.com/nope | head -n 1    # 404 (serves 404.html)
```

## 5. Troubleshooting
| Symptom | Likely cause |
|---|---|
| Domain stuck on *Verifying* | The `CNAME` record is missing, points at the wrong project, or has an old conflicting `A`/`AAAA` record |
| Browser shows a certificate error right after setup | Universal SSL is still being issued. Wait and retry |
| Redirect loop | Encryption mode is *Flexible* while the origin forces HTTPS. Use *Full (strict)* |
| `www` does not resolve | No proxied DNS record exists for `www`, so the redirect rule never sees the request |
