# Storage Abstraction Layer

This module provides a storage abstraction layer that allows easy switching between different storage providers (AWS S3, Hetzner Object Storage, etc.) without changing application code.

**Production:** Use **Hetzner Object Storage** for org files and meeting recordings. Do **not** use Hetzner Storage Box for app uploads — see [HETZNER_OBJECT_STORAGE.md](../../docs/HETZNER_OBJECT_STORAGE.md).

**Health check:** `GET /api/health/storage`

## Features

- ✅ **Provider Agnostic** - Switch storage providers with one environment variable
- ✅ **Type Safe** - Full TypeScript support
- ✅ **Easy Testing** - Mock providers for unit tests
- ✅ **Future Proof** - Add new providers easily

## Quick Start

### 1. Set Environment Variables

```env
# Storage provider: 'hetzner' (default) or 'aws'
STORAGE_PROVIDER=hetzner

# For Hetzner (default):
HETZNER_ACCESS_KEY=your-access-key
HETZNER_SECRET_KEY=your-secret-key
HETZNER_ENDPOINT=https://your-bucket.your-objectstorage.com
HETZNER_BUCKET_NAME=your-bucket-name
HETZNER_PUBLIC_URL=https://your-bucket.your-objectstorage.com

# For AWS (optional):
AWS_S3_ACCESS_KEY=your-access-key
AWS_S3_SECRET_KEY=your-secret-key
AWS_S3_REGION=us-east-1
AWS_S3_BUCKET_NAME=your-bucket-name
```

### 2. Use in Your Code

```typescript
import { uploadFile, getFileUrl, deleteFile } from '../storage';

const result = await uploadFile('agencies/123.png', base64Data, 'image/png');
console.log(result.url); // Public URL

const url = getFileUrl('agencies/123.png');
await deleteFile('agencies/123.png');
```

## API Reference

### `uploadFile(fileName, base64Data, mimeType)`

Upload a file to storage.

```typescript
const result = await uploadFile(
  'agencies/123.png',
  'data:image/png;base64,iVBORw0KGgo...',
  'image/png'
);
// Returns: { key: 'agencies/123.png', url: 'https://...' }
```

### `getFileUrl(key)`

Get the public URL for a file.

```typescript
const url = getFileUrl('agencies/123.png');
// Returns: 'https://bucket.example.com/agencies/123.png'
```

### `deleteFile(key)`

Delete a file from storage.

```typescript
await deleteFile('agencies/123.png');
```

### `fileExists(key)`

Check if a file exists.

```typescript
const exists = await fileExists('agencies/123.png');
// Returns: true or false
```

### `copyFile(fromKey, toKey)`

Copy a file to a new location.

```typescript
const newUrl = await copyFile('old/path.png', 'new/path.png');
```

## Switching Providers

The default is **Hetzner**. To use AWS instead:

```bash
STORAGE_PROVIDER=aws
```

**No code changes needed!** 🎉

## Architecture

```
Your Services
    ↓
Storage Module (Public API)
    ↓
Storage Factory
    ↓
┌─────────────┬─────────────┐
│   Hetzner   │     AWS     │
│   Provider  │   Provider  │
└─────────────┴─────────────┘
```

## Adding New Providers

1. Create a new provider class implementing `IStorageProvider`:

```typescript
// src/app/storage/providers/digitalocean.provider.ts
import { IStorageProvider } from '../storage.interface';

export class DigitalOceanStorageProvider implements IStorageProvider {
  // Implement all interface methods
}
```

2. Add to factory:

```typescript
// src/app/storage/storage.factory.ts
case 'digitalocean':
  this.provider = new DigitalOceanStorageProvider();
  break;
```

3. Done! Use it with `STORAGE_PROVIDER=digitalocean`

## Testing

You can inject a mock provider for testing:

```typescript
import { StorageFactory } from '../storage';
import { IStorageProvider } from '../storage/storage.interface';

class MockStorageProvider implements IStorageProvider {
  async upload() {
    return { key: 'test.png', url: 'https://test.com/test.png' };
  }
  // ... implement other methods
}

// In your test
StorageFactory.setProvider(new MockStorageProvider());
```

## Troubleshooting

### "Storage provider configuration missing"

Make sure all required environment variables are set for your chosen provider.

### "Failed to upload file"

- Check your credentials are correct
- Verify bucket name exists
- Check network connectivity
- Verify bucket permissions

## Support

For issues or questions, check the main documentation or contact the development team.


