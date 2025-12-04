<?php
class Database {
    private $host = 'localhost';
    private $db_name = 'cs';
    private $username = 'cs';
    private $password = '123456';
    private $conn;

    public function getConnection() {
        $this->conn = null;
        
        try {
            // 直接连接到指定数据库
            $this->conn = new PDO(
                "mysql:host=" . $this->host . ";dbname=" . $this->db_name . ";charset=utf8mb4",
                $this->username,
                $this->password,
                [
                    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                    PDO::ATTR_TIMEOUT => 5
                ]
            );
            
        } catch(PDOException $exception) {
            // 如果数据库不存在，尝试创建
            if ($exception->getCode() == 1049) {
                try {
                    $conn = new PDO(
                        "mysql:host=" . $this->host . ";charset=utf8mb4",
                        $this->username,
                        $this->password,
                        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
                    );
                    $conn->exec("CREATE DATABASE IF NOT EXISTS {$this->db_name}");
                    $conn = null;
                    
                    // 重新连接
                    $this->conn = new PDO(
                        "mysql:host=" . $this->host . ";dbname=" . $this->db_name . ";charset=utf8mb4",
                        $this->username,
                        $this->password,
                        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
                    );
                    
                } catch(PDOException $createException) {
                    die("数据库创建失败: " . $createException->getMessage());
                }
            } else {
                die("数据库连接失败: " . $exception->getMessage());
            }
        }

        // 初始化表（如果不存在）
        $this->initializeTables();

        return $this->conn;
    }
    
    private function initializeTables() {
        try {
            // 检查competitors表是否存在
            $stmt = $this->conn->query("SHOW TABLES LIKE 'competitors'");
            if ($stmt->rowCount() == 0) {
                // 执行初始化SQL
                $sql = "
                CREATE TABLE competitors (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    competitor_number VARCHAR(50) NOT NULL,
                    status ENUM('waiting', 'scoring', 'completed') DEFAULT 'waiting',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
                );
                
                CREATE TABLE judges (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    judge_name VARCHAR(100) NOT NULL UNIQUE,
                    status ENUM('online', 'offline') DEFAULT 'offline',
                    last_active TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
                
                CREATE TABLE scores (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    competitor_id INT NOT NULL,
                    judge_id INT NOT NULL,
                    score DECIMAL(4,2) NOT NULL,
                    submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (competitor_id) REFERENCES competitors(id) ON DELETE CASCADE,
                    FOREIGN KEY (judge_id) REFERENCES judges(id) ON DELETE CASCADE,
                    UNIQUE KEY unique_competitor_judge (competitor_id, judge_id)
                );
                
                INSERT INTO judges (judge_name) VALUES 
                ('评委1'),
                ('评委2'),
                ('评委3'),
                ('评委4'),
                ('评委5');
                
                -- 选手数据已清空，可根据需要添加新的选手
                ";
                
                // 执行SQL语句
                $this->conn->exec($sql);
            }
        } catch(PDOException $e) {
            error_log("初始化表失败: " . $e->getMessage());
        }
    }
}
?>