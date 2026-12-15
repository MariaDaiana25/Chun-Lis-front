# Agatha Christie: Death on the Cards – Frontend

**Grupo:** Chun-Lis  
**Institución:** Universidad Nacional de Córdoba (UNC)

Interfaz web del juego de cartas **Agatha Christie: Death on the Cards**, desarrollada en equipo. Se conecta con la API REST del backend para gestionar partidas, turnos e interacción del usuario en tiempo real.

* **Repositorio Backend:** [Ver repositorio de Backend](https://github.com/MariaDaiana25/Chun-Lis-back)

## Tecnologías y herramientas

* **Frontend:** JavaScript, React
* **Entorno:** Node.js, npm
* **Testing:** Pruebas automatizadas con medición de cobertura
* **Flujo de trabajo:** Git, Pull Requests y gestión de tickets en Jira

## Cómo ejecutar el proyecto localmente

### 1. Instalar dependencias

```bash
npm install
```

### 2. Ejecutar en modo desarrollo

```bash
npm run dev
```

*(Asegurate de tener levantado el servidor del backend para que la aplicación funcione correctamente).*

## Tests y cobertura

Ejecutar la suite de pruebas sin cobertura:

```bash
npm run test
```

Ejecutar las pruebas midiendo coverage:

```bash
npm run test -- --coverage
```
