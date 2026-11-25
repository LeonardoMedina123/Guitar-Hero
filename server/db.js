import sql from 'mssql/msnodesqlv8.js'

let poolPromise

export function getPool() {
  if (!process.env.DB_CONNECTION_STRING) {
    throw new Error('Falta configurar DB_CONNECTION_STRING en .env')
  }

  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool({
      connectionString: process.env.DB_CONNECTION_STRING,
      driver: 'msnodesqlv8',
      options: {
        trustedConnection: true,
        trustServerCertificate: true,
      },
    }).connect().catch((error) => {
      poolPromise = undefined
      throw error
    })
  }

  return poolPromise
}

export { sql }
