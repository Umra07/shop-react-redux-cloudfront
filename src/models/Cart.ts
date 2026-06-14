import { CartItem } from "~/models/CartItem";

export type Cart = {
  id: string;
  user_id: string;
  status: string;
  created_at: string;
  updated_at: string;
  items: CartItem[];
};
