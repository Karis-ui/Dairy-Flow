import { Router } from 'express';
import { asyncHandler } from '../utils/helpers.js';
import { logger } from '../config/logger.js';
import { paymentProvider } from '../services/payments/provider.js';
import { applyProviderResult } from '../services/payment.service.js';

const router = Router();

router.post('/b2c/result',asyncHandler(async(req,res) =>{
    res.status(200).json({ResultCode:0,ResultDesc:'Accepted'});
    try{
        const outcome = paymentProvider.parseResult(req.body);
        const result = await applyProviderResult(outcome);
        logger.info(`M-Pesa B2C result processed: ${JSON.stringify(result)}`);
    }catch(e){
        logger.error(`Failed to process M-Pesa B2C result: ${e.message}`,{error:e});
    }
}));

router.post('/b2c/timeout',asyncHandler(async(req,res) =>{
    res.status(200).json({ResultCode:0,ResultDesc:'Accepted'});
    try{
        const outcome = paymentProvider.parseTimeout(req.body);
        if(outcome.kind !== 'timeout') return;
        const result = await applyProviderResult(outcome);
        logger.info(`M-Pesa B2C timeout processed: ${JSON.stringify(result)}`);
    }catch(e){
        logger.error(`Failed to process M-Pesa B2C timeout: ${e.message}`,{error:e});
    }
}));

export default router;