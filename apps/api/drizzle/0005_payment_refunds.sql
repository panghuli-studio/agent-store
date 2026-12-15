ALTER TABLE `subscriptions` ADD COLUMN `lifetime_payment_id` text;
--> statement-breakpoint
CREATE TABLE `payment_refunds` (
  `refund_id` text NOT NULL,
  `payment_id` text NOT NULL,
  `order_id` text NOT NULL,
  `store_id` text NOT NULL,
  `mode` text NOT NULL CHECK (`mode` IN ('test', 'prod')),
  `currency` text NOT NULL,
  `amount` text,
  `original_amount` text,
  `event_timestamp` text NOT NULL,
  PRIMARY KEY (`store_id`, `mode`, `refund_id`)
);
--> statement-breakpoint
CREATE INDEX `payment_refunds_payment_idx` ON `payment_refunds` (`store_id`, `mode`, `order_id`, `payment_id`);
