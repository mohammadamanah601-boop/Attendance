const app = require('./app');
const config = require('./config');

app.listen(config.port, () => {
  console.log(`Employee tracker API listening on port ${config.port}`);
});
