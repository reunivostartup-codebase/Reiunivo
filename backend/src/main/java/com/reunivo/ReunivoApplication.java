package com.reunivo;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class ReunivoApplication {

    public static void main(String[] args) {
        SpringApplication.run(ReunivoApplication.class, args);
    }
}
