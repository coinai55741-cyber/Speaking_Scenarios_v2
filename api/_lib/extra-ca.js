// 長問部分伺服器（hakka-score、hktrans 等 *.bronci.com.tw）只送出網站憑證、沒附中繼憑證，
// 瀏覽器和 Windows 會自己補，但 Node（Vercel）會擋下（UNABLE_TO_VERIFY_LEAF_SIGNATURE）。
// 這裡附上缺少的中繼憑證，跟 Node 內建的根憑證一起用；對方補好憑證鏈後可以拿掉。
// Certum DV TLS G2 R39 CA（簽發者 Certum Trusted Root CA，到期 2039-06-05，SHA1 7A63DCBBBB25987AE299416BAA24F04465D302FD）
const tls = require("tls");

const CERTUM_DV_TLS_G2_R39 = `-----BEGIN CERTIFICATE-----
MIIGnTCCBIWgAwIBAgIRAKgt2eXcr98TIF5wBD5rlagwDQYJKoZIhvcNAQENBQAwejELMAkGA1UE
BhMCUEwxITAfBgNVBAoTGEFzc2VjbyBEYXRhIFN5c3RlbXMgUy5BLjEnMCUGA1UECxMeQ2VydHVt
IENlcnRpZmljYXRpb24gQXV0aG9yaXR5MR8wHQYDVQQDExZDZXJ0dW0gVHJ1c3RlZCBSb290IENB
MB4XDTI0MDYxODA3NDEyMloXDTM5MDYwNTA3NDEyMlowUjELMAkGA1UEBhMCUEwxITAfBgNVBAoM
GEFzc2VjbyBEYXRhIFN5c3RlbXMgUy5BLjEgMB4GA1UEAwwXQ2VydHVtIERWIFRMUyBHMiBSMzkg
Q0EwggIiMA0GCSqGSIb3DQEBAQUAA4ICDwAwggIKAoICAQCo52NXEXWoO2w6zQeBtNerd5ahhe8R
gM8XVpwGEFoovjHc4K+Cp3auUWVlt7/ARthJoxOttF+jaSrlSve9mWnmTJOo1QLuoOTWuZ9XUkMj
DG1ztTbFsgRqQyOtZsDqniHD79wqD49DQW4geVslp9/LiTQKUpPawtAwpBeoaRXL8RJ8xjNA+2bE
r6vesz2MEvvhpWBSWNAIR5O5YbiLztQ9KdOuBYS0CW59ptuCjg3AuLcp8aOjk9z/kJc8xKkO48hL
Tp+HpdHkuI+iFWZn0aCLlM/ngpdoBw+NGs6TMC8B6BcK7y/zl8FsNC4gE86Kfd8J9zWhCA7umHnB
XCSYCKRxH5o7DtoGiWXvcRKYpGtWt9czdUa1edSk5mTrwZGEXLAkX1ECiAq4GS5vEGjrEQ1ux8ma
g2LDh7ZnXdcyzkKZKGsx7uExe3Nx5gWWZMXFrZ5v+uxynKogHUY2vdIMB3dn9qRYwpzvn3msfBbk
RTAcS9eis1AY0Xxqlt3aXkVyqfKhdJxOPpzATM+Ve4jZSd1nLzEj+kFuHnv2jyOY3Vb35n3EmW8y
AwG1OWX/QnemMA5s2fZ+ZydHOTG4DkwXnaTrR/vUhM+FNywNUlvzYjcM6zt3Ysf9M1hK5PjUEKzs
Pf5BrIp0fs1zhlVC+cgBN2+JPtYwxP1nNpxwBgtIPoTk6wIDAQABo4IBRDCCAUAwcQYIKwYBBQUH
AQEEZTBjMDcGCCsGAQUFBzAChitodHRwOi8vc3ViY2EucmVwb3NpdG9yeS5jZXJ0dW0ucGwvY3Ry
Y2EuY2VyMCgGCCsGAQUFBzABhhxodHRwOi8vc3ViY2Eub2NzcC1jZXJ0dW0uY29tMB8GA1UdIwQY
MBaAFIz7HHW8AtOfTi5I2flgVKrEs0/6MBIGA1UdEwEB/wQIMAYBAf8CAQAwNQYDVR0fBC4wLDAq
oCigJoYkaHR0cDovL3N1YmNhLmNybC5jZXJ0dW0ucGwvY3RyY2EuY3JsMB0GA1UdJQQWMBQGCCsG
AQUFBwMCBggrBgEFBQcDATAOBgNVHQ8BAf8EBAMCAQYwEQYDVR0gBAowCDAGBgRVHSAAMB0GA1Ud
DgQWBBQzqHe3AThvXx8kJKIebBTjbiID3zANBgkqhkiG9w0BAQ0FAAOCAgEACDQ1ggBelZZ/NYs1
nFKWHnDrA8Y4pv0lvxLzSAC4ejGavMXqPTXHA+DEh9kHNd8tVlo24+6YN96Gspb1kMXRuuql23/6
R6Fpqg49dkQ1/DobsWvAHoYeZvsaAgaKRD3bvsAcB0JBhyBVT/88S9guDnS5YKMldiLMkVW1Nosk
d4dHEJ2mkJcVzJIJ0Y4johA1lC1JnZMjkB8ZTNIblkgJK6PqlhYkeMOkx+XbmUuUgh29T0sPne7/
V6PHnbEJIxUs40+iLCF0HrdqZypjvWQqpSmHRHI3UWVERDeERca0uJ3I+a5ER9vUL9u5ilGG4afy
x7QwzitBG+1rU3nRsHyZg6osILL/MWc0AbWJMyKzQ9Guj+uwq47h6BC9BsWF34pJeDC8EuN3HNxP
lSWSII9lOmwtipvq0EL1iocJhXdlsG+jIUVs/Sl/Um9JiZV+h/MoytnrPrWMIj+0zz6BdaPP2sT6
wcLzpnwYcE9FWSbQrzNpL283EOUkObjc8AIxICzPHGusF0IqsO+sj9XzvLThTjKfFlzx4NR8gbK7
m8sXq6cgP4UAtyvDswebFIRQiuhjqOT9G7+56+4zC0RaEZx/LwoFE+ObVXxX674szQvIc+7WPCoo
VsUbwZIikzJqZb4gJQ1OQx23CgyyYlsPHIDN8FpPkganuCwy++7umTkM7+Q=
-----END CERTIFICATE-----`;

const CA_WITH_CERTUM = [...tls.rootCertificates, CERTUM_DV_TLS_G2_R39];

/* 需要補憑證的主機：長問（bronci.com.tw）的服務 */
function needsExtraCa(url) {
  try { return new URL(url).hostname.endsWith(".bronci.com.tw"); } catch (e) { return false; }
}

/**
 * 跟 fetch 用法一樣（回傳標準 Response），但連線時帶上 CA_WITH_CERTUM。
 * 內建 fetch 不能指定憑證，所以用 https.request；body（字串、FormData、URLSearchParams…）先交給 Request 轉成位元組。
 */
async function fetchWithExtraCa(url, opts = {}) {
  const https = require("https");
  const { signal, ...rest } = opts;
  const request = new Request(url, rest);
  const body = rest.body == null ? null : Buffer.from(await request.arrayBuffer());
  const headers = Object.fromEntries(request.headers.entries());
  if (body) headers["content-length"] = String(body.length);

  return new Promise((resolve, reject) => {
    const req = https.request(url, { method: request.method, headers, ca: CA_WITH_CERTUM }, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => {
        const resHeaders = new Headers();
        for (const [k, v] of Object.entries(res.headers)) {
          if (v != null) resHeaders.set(k, Array.isArray(v) ? v.join(", ") : String(v));
        }
        const status = res.statusCode || 502;
        const noBody = status === 204 || status === 304;
        resolve(new Response(noBody ? null : Buffer.concat(chunks), { status, statusText: res.statusMessage || "", headers: resHeaders }));
      });
      res.on("error", reject);
    });
    req.on("error", reject);
    if (signal) {
      if (signal.aborted) req.destroy(Object.assign(new Error("aborted"), { name: "AbortError" }));
      signal.addEventListener("abort", () => req.destroy(Object.assign(new Error("aborted"), { name: "AbortError" })), { once: true });
    }
    req.end(body || undefined);
  });
}

module.exports = { CA_WITH_CERTUM, needsExtraCa, fetchWithExtraCa };
