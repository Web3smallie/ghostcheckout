module ghostcheckout::receipt {
    use sui::object::{Self, UID};
    use sui::tx_context::TxContext;
    use sui::coin::{Self, Coin};
    use sui::transfer;
    use sui::clock::{Self, Clock};
    use sui::event;
    use std::string::{Self, String};

    public struct Receipt has key, store {
        id: UID,
        order_id: String,
        product_id: String,
        buyer_address: address,
        merchant_id: String,
        amount: u64,
        currency: String,
        timestamp: u64,
        payment_status: String,
        transaction_digest: String,
    }

    public struct PaymentSettled has copy, drop {
        order_id: String,
        receipt_id: address,
        buyer_address: address,
        amount: u64,
    }

    /// Original mint function kept for compatibility
    public fun mint_receipt(
        order_id: vector<u8>,
        product_id: vector<u8>,
        merchant_id: vector<u8>,
        amount: u64,
        currency: vector<u8>,
        timestamp: u64,
        transaction_digest: vector<u8>,
        ctx: &mut TxContext
    ) {
        let receipt = Receipt {
            id: object::new(ctx),
            order_id: string::utf8(order_id),
            product_id: string::utf8(product_id),
            buyer_address: sui::tx_context::sender(ctx),
            merchant_id: string::utf8(merchant_id),
            amount,
            currency: string::utf8(currency),
            timestamp,
            payment_status: string::utf8(b"paid"),
            transaction_digest: string::utf8(transaction_digest),
        };
        transfer::transfer(receipt, sui::tx_context::sender(ctx));
    }

    /// New generic process_purchase with events
    public entry fun process_purchase<T>(
        payment: Coin<T>,
        merchant: address,
        order_id: vector<u8>,
        product_id: vector<u8>,
        merchant_id: vector<u8>,
        amount: u64,
        clock: &Clock,
        ctx: &mut TxContext
    ) {
        assert!(coin::value(&payment) == amount, 0);

        transfer::public_transfer(payment, merchant);

        let buyer = sui::tx_context::sender(ctx);
        let receipt_uid = object::new(ctx);
        let receipt_id = object::uid_to_address(&receipt_uid);

        let receipt = Receipt {
            id: receipt_uid,
            order_id: string::utf8(order_id),
            product_id: string::utf8(product_id),
            buyer_address: buyer,
            merchant_id: string::utf8(merchant_id),
            amount,
            currency: string::utf8(b"SUI"),
            timestamp: clock::timestamp_ms(clock),
            payment_status: string::utf8(b"paid"),
            transaction_digest: string::utf8(b""),
        };

        transfer::public_transfer(receipt, buyer);

        event::emit(PaymentSettled {
            order_id: string::utf8(order_id),
            receipt_id,
            buyer_address: buyer,
            amount,
        });
    }

    public fun get_order_id(receipt: &Receipt): &String {
        &receipt.order_id
    }

    public fun get_amount(receipt: &Receipt): u64 {
        receipt.amount
    }

    public fun get_status(receipt: &Receipt): &String {
        &receipt.payment_status
    }
}