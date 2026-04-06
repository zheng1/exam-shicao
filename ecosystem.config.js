module.exports = {
  apps: [{
    name: 'exam-shicao',
    script: 'server.js',
    env: { NODE_ENV: 'production', PORT: 35003 },
    restart_delay: 3000,
    max_restarts: 10,
  }],
};
