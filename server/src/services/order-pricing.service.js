import { ProductLot } from "../models/Processing.js";
import { ApiError } from "../utils/ApiError.js";

export async function priceOrder(processor,items) {
    if(!Array(items) || !items.length) throw ApiError.badRequest("Add at least one item");
    const lines = [];
    let totalMinor = 0;

    for(const it of items){
        const lot = await ProductLot.findOne({
            facility:processor,
            product:it.product,
            unit:it.unit,
            status:'available',
            remaining:{$gt:0},
            expiryDate:{$gt: new Date()},
        }).sort({expiryDate: 1}).lean();

        if(!lot) throw ApiError.conflict(`No available stock for ${it.product.replace('_',' ')}`);
        if(lot.remaining < it.quantity){
            throw ApiError.conflict(`Only ${lot.remaining} ${it.unit} of ${it.product.replace('_',' ')} available`);
        }

        const lineTotal = lot.priceMinor * it.quantity;
        lines.push({...it,priceMinor: lot.priceMinor,lineTotalMinor: lineTotal});
        totalMinor += lineTotal;
    }
    return {totalMinor,lines};
}