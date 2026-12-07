FROM nginx:alpine

COPY index.html melody-data.js staff-accidentals.js /usr/share/nginx/html/
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
