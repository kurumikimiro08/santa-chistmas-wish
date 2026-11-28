import { handle } from '../lib/handler.js';

export default {
  fetch(request) {
    return handle(request);
  },
};
