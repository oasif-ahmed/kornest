import fs from 'fs';

fetch('https://app.banani.co/api/mcp/mcp', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer bnni_xwfJENnRh5egObwQOJBL3B8nimffYDHN',
    'Content-Type': 'application/json',
    'Accept': 'application/json, text/event-stream'
  },
  body: JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: {
      name: "banani_get_selected_designs",
      arguments: {}
    }
  })
})
.then(res => res.text())
.then(text => fs.writeFileSync('mcp_result.json', text, 'utf8'))
.catch(console.error);
