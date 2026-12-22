# Spark: simple shop

A static site with no build step. Serve the folder with any web server (`npx serve .`).

- `index.html`: all copy, in order.
- `css/style.css`: colours, fonts and spacing are tokens at the top.
- `js/shop.js`: `PRODUCTS` holds names and prices. `ORDERS` says where orders go: set `endpoint` (the order is sent as a JSON POST) or `whatsapp` (the order opens as a written message). While both are empty, checkout stays closed and points to Talabat Mart.
- `img/`: `line`, `one` and `twelve` are rendered product stills; `court` and `peak` are brand photographs.
