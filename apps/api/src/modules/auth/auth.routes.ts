import express, { Application, Response, Request } from 'express';

const app: Application = express();

const port: number = parseInt(<string>process.env.PORT, 10) || 3000;

app.get('/', (_req, _res) => {
  _res.send('Hello');
});

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}/`);
});
