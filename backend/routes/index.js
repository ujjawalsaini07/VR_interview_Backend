const rolesRouter = require('./roles');
const candidatesRouter = require('./candidates');
const reportsRouter = require('./reports');
const sessionsRouter = require('./sessions');

function setupRESTRoutes(app) {
  app.use('/api/roles', rolesRouter);
  app.use('/api/candidates', candidatesRouter);
  app.use('/api/reports', reportsRouter);
  app.use('/api/sessions', sessionsRouter);
}

module.exports = { setupRESTRoutes };
