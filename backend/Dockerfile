# Stage 1: build the jar with Maven and Java 17.
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q dependency:go-offline
COPY src ./src
RUN mvn -q -DskipTests package

# Stage 2: a small image with only a Java runtime (Alpine, about a third of the Ubuntu one) and the jar.
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
RUN addgroup -S app && adduser -S -G app -H app
COPY --from=build --chown=app:app /app/target/reunivo-backend-*.jar app.jar
USER app
EXPOSE 8080
# MaxRAMPercentage: use the container's memory limit sensibly. Small hosts (Render free) have little memory.
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-XX:+ExitOnOutOfMemoryError", "-jar", "app.jar"]
