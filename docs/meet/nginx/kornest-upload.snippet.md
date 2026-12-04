# Nginx upload limits for Kornest meeting recordings.
# Apply on VPS:
#   sudo bash docs/meet/scripts/nginx-upload-limits.sh

server {
    server_name kornest.jetixia.com;
    client_max_body_size 500M;

    location /api/upload {
        client_max_body_size 500M;
        proxy_pass http://localhost:8000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_connect_timeout 300s;
        proxy_send_timeout 300s;
        proxy_read_timeout 300s;
    }

    # ... rest of kornest server block ...
}
