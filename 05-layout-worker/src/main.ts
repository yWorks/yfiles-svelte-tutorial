import App from './App.svelte'
import { mount } from 'svelte'

const target = document.getElementById('app')!

// Mount the root Svelte component
mount(App, { target })
