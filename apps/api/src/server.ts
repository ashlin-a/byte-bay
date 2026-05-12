import app from './app.js';
import { initializeBucketCors } from './config/s3.js';

const port = parseInt(process.env.PORT ?? '3000', 10);

await initializeBucketCors();

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
