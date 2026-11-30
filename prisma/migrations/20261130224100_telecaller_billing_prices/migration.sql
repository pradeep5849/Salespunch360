INSERT INTO "billing_prices" ("role","period","amount","currency")
SELECT v.role::"BillingRole",v.period::"BillingPeriod",v.amount,'INR'
FROM (VALUES ('ADMIN','SIX_MONTH',1400),('ADMIN','YEARLY',2800),('MANAGER','SIX_MONTH',1100),('MANAGER','YEARLY',2100),('SALES','SIX_MONTH',800),('SALES','YEARLY',1500),('TELECALLER','SIX_MONTH',600),('TELECALLER','YEARLY',1000)) AS v(role,period,amount)
WHERE NOT EXISTS (SELECT 1 FROM "billing_prices" p WHERE p."role"=v.role::"BillingRole" AND p."period"=v.period::"BillingPeriod" AND p."currency"='INR' AND p."effectiveUntil" IS NULL);
