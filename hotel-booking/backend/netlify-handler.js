const serverless = require('serverless-http');
const app = require('./server');

const baseHandler = serverless(app);

module.exports = async (event, context) => {
  context.callbackWaitsForEmptyEventLoop = false;
  if (event.path && event.path.startsWith('/.netlify/functions/api')) {
    event.path = '/api' + event.path.slice('/.netlify/functions/api'.length);
  }
  return baseHandler(event, context);
};
