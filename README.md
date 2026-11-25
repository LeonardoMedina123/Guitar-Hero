# Guitar Hero

Tienda en React con una API Express y SQL Server LocalDB. El catálogo empieza vacío: las cuentas y productos que se creen se guardan en la base de datos.

## Requisitos

- Node.js
- SQL Server Express LocalDB
- ODBC Driver 17 for SQL Server

La configuración local está en `.env` y apunta a `(localdb)\MSSQLLocalDB` usando la autenticación integrada de Windows. Inicializa la base de datos y las tablas desde la raíz del proyecto:

```powershell
sqlcmd -S "(localdb)\MSSQLLocalDB" -E -i database\init.sql
npm install
npm run dev
```

Abre la dirección de Vite que muestra la terminal. `npm run dev` inicia la API y Vite; `/api/health` permite comprobar la conexión a la base de datos. Para producción, ejecuta `npm run build` y después `npm start`.

## Cuentas y administración

Regístrate desde **Mi cuenta**. Las cuentas nuevas tienen `IsAdmin = 0` y no se crea ningún administrador por defecto. Para habilitar manualmente una cuenta, primero regístrala y luego ejecuta en SQL Server:

```sql
UPDATE dbo.Users SET IsAdmin = 1 WHERE Email = N'correo@ejemplo.com';
```

Al iniciar sesión nuevamente, el usuario con permisos verá el panel para publicar productos. Sus cambios se guardan en `dbo.Products` y se reflejan en las categorías Guitarras, Bajos, Cuerdas y Accesorios. La aplicación no procesa pagos; el checkout permanece deshabilitado hasta conectar un proveedor.
