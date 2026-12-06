# ── Dockerfile – order-service ──────────────────────────────────────────
# Le contexte de build est la RACINE du depot (voir docker-compose.yml),
# car chaque service herite du pom parent parcelflow-parent.

# Stage 1 – compilation Maven (mémoire limitée pour Docker Desktop 2.8 Go)
FROM maven:3.9.6-eclipse-temurin-17 AS builder
WORKDIR /build
ENV MAVEN_OPTS="-Xmx512m -XX:MaxMetaspaceSize=256m"
COPY pom.xml .
COPY api-gateway/pom.xml api-gateway/
COPY order-service/pom.xml order-service/
COPY carrier-service/pom.xml carrier-service/
COPY tracking-service/pom.xml tracking-service/
COPY order-service/src order-service/src
# JAXB plugin reads carrier XSD; protobuf plugin reads tracking .proto
COPY carrier-service/src/main/resources carrier-service/src/main/resources
COPY tracking-service/src/main/proto tracking-service/src/main/proto
RUN --mount=type=cache,target=/root/.m2 mvn -pl order-service -am package -DskipTests

# Stage 2 – image d'execution legere (JRE seulement)
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
RUN addgroup -S parcelflow && adduser -S parcelflow -G parcelflow
USER parcelflow
COPY --from=builder /build/order-service/target/*.jar app.jar
EXPOSE 8081
ENTRYPOINT ["java", "-Djava.security.egd=file:/dev/./urandom", "-jar", "app.jar"]
