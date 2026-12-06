import {
  decideMedusaShipmentAction,
  isMedusaOrderFullyShipped,
} from "../medusa-fulfillment-sync";

describe("Medusa fulfillment synchronization", () => {
  it("ships an existing fulfillment that has no shipment timestamp", () => {
    expect(
      decideMedusaShipmentAction({
        id: "order_01",
        items: [{ id: "item_01", quantity: 1 }],
        fulfillments: [
          {
            id: "ful_01",
            shipped_at: null,
            canceled_at: null,
            items: [{ line_item_id: "item_01", quantity: 1 }],
          },
        ],
      }),
    ).toEqual({
      type: "ship_existing",
      fulfillment_ids: ["ful_01"],
    });
  });

  it("does not create a duplicate shipment", () => {
    expect(
      decideMedusaShipmentAction({
        id: "order_01",
        items: [{ id: "item_01", quantity: 1 }],
        fulfillments: [
          {
            id: "ful_01",
            shipped_at: "2026-07-19T00:00:00Z",
            canceled_at: null,
            items: [{ line_item_id: "item_01", quantity: 1 }],
          },
        ],
      }),
    ).toEqual({
      type: "already_shipped",
      fulfillment_ids: ["ful_01"],
    });
  });

  it("creates a new fulfillment when only canceled fulfillments exist", () => {
    expect(
      decideMedusaShipmentAction({
        id: "order_01",
        items: [{ id: "item_01", quantity: "1" }],
        fulfillments: [
          {
            id: "ful_canceled",
            shipped_at: null,
            canceled_at: "2026-07-19T00:00:00Z",
          },
        ],
      }),
    ).toEqual({
      type: "create_and_ship",
      items: [{ id: "item_01", quantity: 1 }],
    });
  });

  it("部分履約不得視為整張訂單已出貨", () => {
    const order = {
      id: "order_01",
      items: [
        { id: "item_01", quantity: 1 },
        { id: "item_02", quantity: 1 },
      ],
      fulfillments: [
        {
          id: "ful_01",
          shipped_at: "2026-07-19T00:00:00Z",
          canceled_at: null,
          items: [{ line_item_id: "item_01", quantity: 1 }],
        },
      ],
    };

    expect(isMedusaOrderFullyShipped(order)).toBe(false);
    expect(decideMedusaShipmentAction(order)).toEqual({
      type: "create_and_ship",
      items: [{ id: "item_02", quantity: 1 }],
    });
  });

  it("同一品項只履約部分數量時建立剩餘數量", () => {
    expect(
      decideMedusaShipmentAction({
        id: "order_01",
        items: [{ id: "item_01", quantity: 2 }],
        fulfillments: [
          {
            id: "ful_01",
            shipped_at: null,
            canceled_at: null,
            items: [{ line_item_id: "item_01", quantity: 1 }],
          },
        ],
      }),
    ).toEqual({
      type: "ship_existing_and_create_remaining",
      fulfillment_ids: ["ful_01"],
      items: [{ id: "item_01", quantity: 1 }],
    });
  });

  it("只有全部非取消履約都覆蓋訂單時才算已出貨", () => {
    expect(
      isMedusaOrderFullyShipped({
        id: "order_01",
        items: [
          { id: "item_01", quantity: 1 },
          { id: "item_02", quantity: 1 },
        ],
        fulfillments: [
          {
            id: "ful_01",
            shipped_at: "2026-07-19T00:00:00Z",
            canceled_at: null,
            items: [
              { line_item_id: "item_01", quantity: 1 },
              { line_item_id: "item_02", quantity: 1 },
            ],
          },
        ],
      }),
    ).toBe(true);
  });
});
