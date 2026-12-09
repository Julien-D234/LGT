module.exports = {
  apps: [
    {
      name: 'lgt-api',
      script: './apps/api/dist/main.js',
      cwd: '/var/www/lgt',
      env: {
        NODE_ENV: 'production',
        PORT: 3000
      },
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      error_file: '/var/log/lgt/api-error.log',
      out_file: '/var/log/lgt/api-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss'
    }
  ]
};
