export function previewLogin(action: string, next: string, message: string) {
  const path = next
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;");
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Private preview · TrackDraw</title>
<style>
*{box-sizing:border-box}
body{margin:0;display:grid;place-items:center;min-height:100dvh;background:#f6f8fb;color:#081122;font:16px/1.5 system-ui,sans-serif}
main{width:min(380px,100% - 40px);padding:36px 0}
header{display:flex;align-items:center;gap:10px;font-size:21px;font-weight:750;letter-spacing:-.7px}
svg{width:34px;height:34px}
h1{font-size:28px;letter-spacing:-1px;margin:36px 0 6px}
p{color:#526079;margin:0 0 24px;font-size:15px}
label,button{font-weight:600;font-size:14px}
input,button{font-family:inherit;width:100%;height:46px;padding:0 14px;border-radius:10px}
input{display:block;background:white;border:1px solid #c5cdda;margin:6px 0 16px;font-size:16px}
button{color:white;background:#005bde;border:0;cursor:pointer}
button:hover{background:#004abe}
:focus-visible{outline:3px solid #75afff;outline-offset:3px}
[role=alert]{color:#a52524}
</style></head>
<body><main><header><svg viewBox="0 0 200 200" aria-hidden="true"><rect x="4" y="4" width="192" height="192" rx="31" fill="#081122" stroke="#081122" stroke-width="8"/>
<path d="M69.1143 154.352C71.111 164.983 66.655 174.763 61 180C52.2997 188.056 38 200 38 200H113.167C125.739 189.061 129.7 170.101 123.485 154.352C118.093 140.688 122.123 130.029 134.216 125.911C135.157 125.591 137 125.319 137 125.319L137 108C132.179 109.165 137 108 123.078 111.35C120.173 112.049 93.8158 118.051 80.5256 127.04C72.0136 132.798 67.1177 143.72 69.1143 154.352Z" fill="#F0761D"/>
<path d="M143 48C156.807 48 168 59.1929 168 73V149C168 151.209 166.209 153 164 153H147C144.791 153 143 151.209 143 149V89C143 80.1634 135.837 73 127 73H74C65.1634 73 58 80.1634 58 89V149C58 151.209 56.2091 153 54 153H37C34.7909 153 33 151.209 33 149V73C33 59.1929 44.1929 48 58 48H143Z" fill="#1E93DB"/></svg>TrackDraw</header>
<h1>Private preview</h1><p>Enter the preview password to continue on this device for 30 days.</p>
<form method="post" action="${action}">
<input type="hidden" name="next" value="${path}">
<label>Password<input type="password" name="password" autocomplete="current-password" required></label>
${message ? '<p role="alert">' + message + "</p>" : ""}
<button type="submit">Open preview</button>
</form></main></body></html>`;
}
