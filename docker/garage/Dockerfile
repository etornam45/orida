# Official dxflrs/garage has no shell; init needs one to run bootstrap steps.
FROM dxflrs/garage:v2.6.0 AS garage

FROM alpine:3.20
COPY --from=garage /garage /garage
COPY init.sh /init.sh
RUN chmod +x /init.sh
ENTRYPOINT ["/bin/sh", "/init.sh"]
