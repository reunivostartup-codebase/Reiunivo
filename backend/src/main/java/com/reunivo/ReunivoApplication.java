package com.reunivo;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

/** Starts the Reunivo backend: a JSON API for lost-and-found QR tags. */
@SpringBootApplication
@ConfigurationPropertiesScan
public class ReunivoApplication {

    /** Entry point. Settings come from application.yml and environment variables. */
    public static void main(String[] args) {
        SpringApplication.run(ReunivoApplication.class, args);
    }
}
