import { App } from './app/App';

const container = document.getElementById('app');
if (!container) throw new Error('missing #app container in index.html');

const app = new App(container);
app.start();
