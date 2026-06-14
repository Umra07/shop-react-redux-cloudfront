import { rest } from "msw";
import API_PATHS from "~/constants/apiPaths";
import { availableProducts, orders, products, cart } from "~/mocks/data";
import { Cart } from "~/models/Cart";
import { CartItem } from "~/models/CartItem";
import { Order } from "~/models/Order";
import { AvailableProduct, Product } from "~/models/Product";

let mockCart: Cart = { ...cart, items: [...cart.items] };

export const handlers = [
  rest.get(`${API_PATHS.product}/products`, (req, res, ctx) => {
    return res(
      ctx.status(200),
      ctx.delay(),
      ctx.json<AvailableProduct[]>(availableProducts)
    );
  }),
  rest.post(`${API_PATHS.product}/products`, (req, res, ctx) => {
    return res(ctx.status(201));
  }),
  rest.delete(`${API_PATHS.product}/products/:productId`, (req, res, ctx) => {
    return res(ctx.status(200));
  }),
  rest.get(`${API_PATHS.product}/products/:productId`, (req, res, ctx) => {
    const product = availableProducts.find((p) => p.id === req.params.productId);
    if (!product) {
      return res(ctx.status(404));
    }
    return res(
      ctx.status(200),
      ctx.delay(),
      ctx.json<AvailableProduct>(product)
    );
  }),
  rest.get(`${API_PATHS.cart}/profile/cart`, (req, res, ctx) => {
    return res(ctx.status(200), ctx.delay(), ctx.json<Cart>(mockCart));
  }),
  rest.put(`${API_PATHS.cart}/profile/cart`, (req, res, ctx) => {
    const body = req.body as CartItem;
    const productId = body.product.id;
    const existing = mockCart.items.find((i) => i.product.id === productId);
    if (body.count === 0) {
      mockCart = { ...mockCart, items: mockCart.items.filter((i) => i.product.id !== productId) };
    } else if (existing) {
      mockCart = { ...mockCart, items: mockCart.items.map((i) => i.product.id === productId ? { ...i, count: body.count } : i) };
    } else {
      mockCart = { ...mockCart, items: [...mockCart.items, body] };
    }
    return res(ctx.status(200), ctx.json<Cart>(mockCart));
  }),
  rest.get(`${API_PATHS.order}/order`, (req, res, ctx) => {
    return res(ctx.status(200), ctx.delay(), ctx.json<Order[]>(orders));
  }),
  rest.put(`${API_PATHS.order}/order`, (req, res, ctx) => {
    return res(ctx.status(200));
  }),
  rest.get(`${API_PATHS.order}/order/:id`, (req, res, ctx) => {
    const order = orders.find((p) => p.id === req.params.id);
    if (!order) {
      return res(ctx.status(404));
    }
    return res(ctx.status(200), ctx.delay(), ctx.json(order));
  }),
  rest.delete(`${API_PATHS.order}/order/:id`, (req, res, ctx) => {
    return res(ctx.status(200));
  }),
  rest.put(`${API_PATHS.order}/order/:id/status`, (req, res, ctx) => {
    return res(ctx.status(200));
  }),
];
